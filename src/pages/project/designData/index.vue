<template>
    <div class="design-data-page">
      <TdMap class="page-map" map-type="satellite" height="100%" />
  
      <div class="form-panel" :class="{ collapsed: isCollapsed }">
        <button class="collapse-btn" @click="toggleCollapse">
          <el-icon>
            <ArrowLeft v-if="!isCollapsed" />
            <ArrowRight v-else />
          </el-icon>
        </button>
  
        <template v-if="!isCollapsed">
          <div class="breadcrumb">
            <span class="breadcrumb-link" @click="goProjectManage">项目管理</span>
            <span class="separator">/</span>
            <span>{{ projectName }}</span>
          </div>
  
          <div class="form-wrapper">
            <h2 class="form-title">设计数据</h2>
  
            <div class="tab-buttons">
              <button
                v-for="tab in tabs"
                :key="tab.key"
                class="tab-btn"
                :class="{ active: activeTab === tab.key }"
                @click="activeTab = tab.key"
              >
                {{ tab.label }}
              </button>
            </div>
  
            <div class="tab-content">
              <template v-if="activeTab === 'road'">
                <div class="section-block">
                  <div class="section-title">
                    <span class="title-bar"></span>
                    施工图纸
                  </div>
  
                  <el-form label-width="110px">
                    <el-form-item label="道路图纸">
                      <el-button type="primary" plain :icon="UploadIcon">
                        点击上传
                      </el-button>
                      <div class="upload-hint">
                        支持dwg,pdf,docx,jpg,png格式（最多上传5个，每个最大100M）
                      </div>
                    </el-form-item>
                  </el-form>
                </div>
  
                <div class="section-block">
                  <div class="section-title">
                    <span class="title-bar"></span>
                    关键数据
                  </div>
  
                  <el-form ref="keyDataFormRef" :model="keyDataForm" label-width="110px">
                    <el-form-item label="道路类型" prop="roadTypeChecked" :rules="roadTypeRules">
                      <el-checkbox-group v-model="keyDataForm.roadTypeChecked">
                        <el-checkbox
                          v-for="type in roadTypeOptions"
                          :key="type"
                          :label="type"
                        >
                          {{ type }}
                        </el-checkbox>
                      </el-checkbox-group>
                    </el-form-item>
                  </el-form>
  
                  <template v-for="type in mainRoadTypes" :key="type">
                    <div
                      v-if="keyDataForm.roadTypeChecked.includes(type)"
                      class="road-sub-form"
                    >
                      <div class="road-sub-title">{{ type }}</div>
  
                      <el-form :model="mainRoadForms[type]" label-width="140px">
                        <div class="width-row">
                          <el-form-item label="路面宽度" required>
                            <el-input
                              v-model="mainRoadForms[type].roadWidth"
                              placeholder="请输入"
                            >
                              <template #append>m</template>
                            </el-input>
                          </el-form-item>
  
                          <el-form-item label="路基宽度" required>
                            <el-input
                              v-model="mainRoadForms[type].baseWidth"
                              placeholder="请输入"
                            >
                              <template #append>m</template>
                            </el-input>
                          </el-form-item>
                        </div>
  
                        <el-form-item label="道路中心线" required>
                          <el-button type="primary" plain size="small" :icon="UploadIcon">
                            点击上传
                          </el-button>
                          <div class="upload-hint">
                            支持kml/kmz格式（须有道路编号）
                          </div>
                        </el-form-item>
  
                        <el-form-item label="路面纵断高程海拔">
                          <el-button type="primary" plain size="small" :icon="UploadIcon">
                            点击上传
                          </el-button>
                          <div class="upload-hint">
                            支持xlsx,kml/kmz格式，xlsx请
                            <span
                              class="download-link"
                              @click="handleDownloadTemplate('elevation')"
                            >
                              下载数据模板
                            </span>
                          </div>
                        </el-form-item>
  
                        <el-form-item label="土石方量" required>
                          <el-button type="primary" plain size="small" :icon="UploadIcon">
                            点击上传
                          </el-button>
                          <div class="upload-hint">
                            支持xlsx格式，请
                            <span
                              class="download-link"
                              @click="handleDownloadTemplate('earthwork')"
                            >
                              下载数据模板
                            </span>
                          </div>
                        </el-form-item>
  
                        <el-form-item label="施工工序" required>
                          <div class="process-section">
                            <div class="process-btn-row">
                              <button
                                v-for="proc in processOptions"
                                :key="proc.key"
                                type="button"
                                class="process-btn"
                                :class="{
                                  disabled: isProcessSelected(type, proc.key)
                                }"
                                :disabled="isProcessSelected(type, proc.key)"
                                @click="addProcess(type, proc)"
                              >
                                {{ proc.key }}
                              </button>
                            </div>
  
                            <div class="process-hint">
                              说明：请按照实际扫描的工序选择，系统会按照该工序及顺序计算工程量。
                            </div>
  
                            <div
                              v-if="mainRoadForms[type].processes.length"
                              class="process-sequence"
                            >
                              <template
                                v-for="(proc, index) in mainRoadForms[type].processes"
                                :key="index"
                              >
                                <span v-if="index > 0" class="arrow">→</span>
                                <span class="process-tag">
                                  {{ proc.key }}
                                  <template v-if="proc.needThickness">
                                    （厚度
                                    <el-input
                                      v-model="proc.thickness"
                                      size="small"
                                      placeholder="0"
                                      style="width: 56px; margin: 0 4px"
                                    />
                                    cm）
                                  </template>
                                </span>
                              </template>
                            </div>
                          </div>
                        </el-form-item>
                      </el-form>
                    </div>
                  </template>
  
                  <div
                    v-if="keyDataForm.roadTypeChecked.includes('检修道路')"
                    class="road-sub-form"
                  >
                    <div class="road-sub-title">检修道路</div>
  
                    <el-form :model="repairRoadForm" label-width="140px">
                      <el-form-item label="路面宽度" required>
                        <el-input
                          v-model="repairRoadForm.roadWidth"
                          placeholder="请输入"
                          style="width: 200px"
                        >
                          <template #append>m</template>
                        </el-input>
                      </el-form-item>
                    </el-form>
                  </div>
                </div>
              </template>
  
              <!-- 风机基础 Tab -->
              <template v-else-if="activeTab === 'fanBase'">
                <div class="section-block">
                  <div class="section-title">
                    <span class="title-bar"></span>
                    风机基础模型
                  </div>
  
                  <div class="add-scheme-row">
                    <span class="add-scheme-btn" @click="addFanBaseScheme">+ 添加方案</span>
                  </div>
  
                  <div
                    v-for="(scheme, index) in fanBaseSchemes"
                    :key="scheme.id"
                    class="fan-base-scheme-block"
                  >
                    <div class="scheme-header">
                      <div class="scheme-title-row">
                        <template v-if="scheme.editing">
                          <el-input
                            v-model="scheme.nameInput"
                            size="small"
                            style="width: 160px"
                            @blur="confirmSchemeName(index)"
                            @keyup.enter="confirmSchemeName(index)"
                            ref="schemeNameInputRefs"
                          />
                        </template>
                        <template v-else>
                          <span class="scheme-name">{{ scheme.name }}</span>
                          <el-icon class="scheme-edit-icon" @click="startEditSchemeName(index)">
                            <Edit />
                          </el-icon>
                        </template>
                        <el-icon class="scheme-close-icon" @click="removeFanBaseScheme(index)">
                          <Close />
                        </el-icon>
                      </div>
                    </div>
  
                    <el-form label-width="120px" class="scheme-form">
                      <el-form-item label="风机基础图纸">
                        <input
                          type="file"
                          accept=".dwg,.pdf,.doc,.docx,.jpg,.png"
                          style="display:none"
                          :ref="el => setFanFileRef(el, index, 'dwg')"
                          @change="handleFanFileChange($event, index, 'dwg')"
                        />
                        <el-button type="primary" plain size="small" :icon="UploadIcon" @click="triggerFanFileInput(index, 'dwg')">
                          点击上传
                        </el-button>
                        <span v-if="scheme.dwgFile" class="uploaded-name">{{ scheme.dwgFile }}</span>
                        <div class="upload-hint">
                          支持dwg,pdf,doc,docx,jpg,png格式
                        </div>
                      </el-form-item>
  
                      <el-form-item label="关键数据" required>
                        <input
                          type="file"
                          accept=".xlsx"
                          style="display:none"
                          :ref="el => setFanFileRef(el, index, 'keyData')"
                          @change="handleFanFileChange($event, index, 'keyData')"
                        />
                        <el-button type="primary" plain size="small" :icon="UploadIcon" @click="triggerFanFileInput(index, 'keyData')">
                          点击上传
                        </el-button>
                        <span v-if="scheme.keyDataFile" class="uploaded-name">{{ scheme.keyDataFile }}</span>
                        <div class="upload-hint">
                          支持xlsx格式，请
                          <span
                            class="download-link"
                            @click.stop="handleDownloadTemplate('fanBaseKey')"
                          >
                            下载模板
                          </span>
                        </div>
                      </el-form-item>
  
                      <el-form-item label="土方量数据" required>
                        <input
                          type="file"
                          accept=".xlsx"
                          style="display:none"
                          :ref="el => setFanFileRef(el, index, 'earthData')"
                          @change="handleFanFileChange($event, index, 'earthData')"
                        />
                        <el-button type="primary" plain size="small" :icon="UploadIcon" @click="triggerFanFileInput(index, 'earthData')">
                          点击上传
                        </el-button>
                        <span v-if="scheme.earthDataFile" class="uploaded-name">{{ scheme.earthDataFile }}</span>
                        <div class="upload-hint">
                          支持xlsx格式，请
                          <span
                            class="download-link"
                            @click.stop="handleDownloadTemplate('fanBaseEarth')"
                          >
                            下载模板
                          </span>
                        </div>
                      </el-form-item>
  
                      <el-form-item label="土石方情况" required>
                        <el-radio-group v-model="scheme.soilType">
                          <el-radio label="岩质">岩质</el-radio>
                          <el-radio label="土质">土质</el-radio>
                        </el-radio-group>
                      </el-form-item>
  
                      <el-form-item label="施工工序" required>
                        <div class="process-section">
                          <div class="process-btn-row">
                            <button
                              v-for="proc in fanBaseProcessOptions"
                              :key="proc.key"
                              type="button"
                              class="process-btn"
                              :class="{
                                active: isFanProcessSelected(index, proc.key)
                              }"
                              @click="toggleFanProcess(index, proc)"
                            >
                              {{ proc.key }}
                            </button>
                          </div>
  
                          <div class="process-hint">
                            说明：请按照实际扫描的工序选择，系统会按照该工序及顺序计算工程量。
                          </div>
  
                          <div
                            v-if="scheme.processes.length"
                            class="process-sequence"
                          >
                            <template
                              v-for="(proc, pIndex) in scheme.processes"
                              :key="pIndex"
                            >
                              <span v-if="pIndex > 0" class="arrow">→</span>
                              <span class="process-tag">
                                {{ proc.key }}
                                <template v-if="proc.needThickness">
                                  （厚度
                                  <el-input
                                    v-model="proc.thickness"
                                    size="small"
                                    placeholder="0"
                                    style="width: 56px; margin: 0 4px"
                                  />
                                  cm）
                                </template>
                              </span>
                            </template>
                          </div>
                        </div>
                      </el-form-item>
                    </el-form>
                  </div>
                </div>
              </template>
  
              <!-- 吊装平台 Tab -->
              <template v-else-if="activeTab === 'liftingPlatform'">
                <div class="section-block">
                  <div class="section-title">
                    <span class="title-bar"></span>
                    吊装平台
                  </div>
  
                  <div class="lifting-platform-block">
                    <div class="lifting-platform-title">风机吊装平台</div>
  
                    <el-form label-width="120px">
                      <el-form-item label="吊装平台图纸">
                        <input
                          type="file"
                          accept=".dwg,.pdf,.doc,.docx,.jpg,.png"
                          style="display:none"
                          ref="lpDwgInput"
                          @change="handleLpFileChange($event, 'dwg')"
                        />
                        <el-button type="primary" plain size="small" :icon="UploadIcon" @click="lpDwgInput?.click()">
                          点击上传
                        </el-button>
                        <span v-if="liftingPlatformForm.dwgFile" class="uploaded-name">{{ liftingPlatformForm.dwgFile }}</span>
                        <div class="upload-hint">
                          支持dwg,pdf,doc,docx,jpg,png格式
                        </div>
                      </el-form-item>
  
                      <el-form-item label="平台边界数据" required>
                        <input
                          type="file"
                          accept=".kml,.kmz"
                          style="display:none"
                          ref="lpBoundaryInput"
                          @change="handleLpFileChange($event, 'boundary')"
                        />
                        <el-button type="primary" plain size="small" :icon="UploadIcon" @click="lpBoundaryInput?.click()">
                          点击上传
                        </el-button>
                        <span v-if="liftingPlatformForm.boundaryFile" class="uploaded-name">{{ liftingPlatformForm.boundaryFile }}</span>
                        <div class="upload-hint">
                          支持kml,kmz格式（需为面类型数据，一个文件支持多个机位数据）
                        </div>
                      </el-form-item>
  
                      <el-form-item label="土方量数据" required>
                        <input
                          type="file"
                          accept=".xlsx"
                          style="display:none"
                          ref="lpEarthInput"
                          @change="handleLpFileChange($event, 'earth')"
                        />
                        <el-button type="primary" plain size="small" :icon="UploadIcon" @click="lpEarthInput?.click()">
                          点击上传
                        </el-button>
                        <span v-if="liftingPlatformForm.earthFile" class="uploaded-name">{{ liftingPlatformForm.earthFile }}</span>
                        <div class="upload-hint">
                          支持xlsx格式，请
                          <span
                            class="download-link"
                            @click.stop="handleDownloadTemplate('liftingEarth')"
                          >
                            下载模板
                          </span>
                        </div>
                      </el-form-item>
  
                      <el-form-item label="土石方情况">
                        <el-radio-group v-model="liftingPlatformForm.soilType">
                          <el-radio label="岩质">岩质</el-radio>
                          <el-radio label="土质">土质</el-radio>
                        </el-radio-group>
                      </el-form-item>
                    </el-form>
                  </div>
                </div>
              </template>
  
              <!-- 升压站 Tab -->
              <template v-else-if="activeTab === 'substation'">
                <div class="section-block">
                  <div class="section-title">
                    <span class="title-bar"></span>
                    施工图纸
                  </div>
  
                  <el-form label-width="110px">
                    <el-form-item label="升压站图纸">
                      <input
                        type="file"
                        accept=".dwg,.pdf,.doc,.docx,.jpg,.png"
                        style="display:none"
                        ref="ssDwgInput"
                        multiple
                        @change="handleSsDwgChange"
                      />
                      <el-button type="primary" plain :icon="UploadIcon" @click="ssDwgInput?.click()">
                        点击上传
                      </el-button>
                      <div v-if="substationForm.dwgFiles.length" class="ss-file-list">
                        <div v-for="(name, i) in substationForm.dwgFiles" :key="i" class="ss-file-item">
                          <span class="uploaded-name">{{ name }}</span>
                          <el-icon class="ss-file-remove" @click="removeSsDwgFile(i)"><Close /></el-icon>
                        </div>
                      </div>
                      <div class="upload-hint">
                        支持dwg,pdf,doc,docx,jpg,png格式（最多上传5个，每个最大100M）
                      </div>
                    </el-form-item>
                  </el-form>
                </div>
  
                <div class="section-block">
                  <div class="section-title">
                    <span class="title-bar"></span>
                    关键数据
                  </div>
  
                  <el-form ref="substationFormRef" :model="substationForm" label-width="110px">
                    <el-form-item label="施工项目" prop="projectsChecked" :rules="substationProjectRules">
                      <el-checkbox-group v-model="substationForm.projectsChecked">
                        <el-checkbox
                          v-for="proj in substationProjectOptions"
                          :key="proj"
                          :label="proj"
                        >
                          {{ proj }}
                        </el-checkbox>
                      </el-checkbox-group>
                    </el-form-item>
                  </el-form>
  
                  <!-- 建筑类项目 -->
                  <template v-for="bldg in substationBuildingTypes" :key="bldg">
                    <div
                      v-if="substationForm.projectsChecked.includes(bldg)"
                      class="road-sub-form"
                    >
                      <div class="road-sub-title">{{ bldg }}</div>
  
                      <el-form :model="substationBuildingForms[bldg]" label-width="140px">
                        <el-form-item label="建筑外墙范围" required>
                          <input
                            type="file"
                            accept=".kml,.kmz"
                            style="display:none"
                            :ref="(el) => setSsBldgRef(bldg, 'wall', el)"
                            @change="handleSsBldgFileChange($event, bldg, 'wallFile')"
                          />
                          <el-button type="primary" plain size="small" :icon="UploadIcon" @click="triggerSsBldgFile(bldg, 'wall')">
                            点击上传
                          </el-button>
                          <span v-if="substationBuildingForms[bldg].wallFile" class="uploaded-name">
                            {{ substationBuildingForms[bldg].wallFile }}
                          </span>
                          <div class="upload-hint">支持kml/kmz格式（需为面类型数据）</div>
                        </el-form-item>
  
                        <el-form-item label="建筑主体高度" required>
                          <el-input
                            v-model="substationBuildingForms[bldg].height"
                            placeholder="请输入"
                            style="width: 200px"
                            @input="(v) => onNumericInput(substationBuildingForms[bldg], 'height', v)"
                          >
                            <template #append>m</template>
                          </el-input>
                        </el-form-item>
  
                        <el-form-item label="土石方量" required>
                          <input
                            type="file"
                            accept=".xlsx"
                            style="display:none"
                            :ref="(el) => setSsBldgRef(bldg, 'earth', el)"
                            @change="handleSsBldgFileChange($event, bldg, 'earthFile')"
                          />
                          <el-button type="primary" plain size="small" :icon="UploadIcon" @click="triggerSsBldgFile(bldg, 'earth')">
                            点击上传
                          </el-button>
                          <span v-if="substationBuildingForms[bldg].earthFile" class="uploaded-name">
                            {{ substationBuildingForms[bldg].earthFile }}
                          </span>
                          <div class="upload-hint">
                            支持xlsx格式，请
                            <span class="download-link" @click.stop="handleDownloadTemplate('substationEarth')">
                              下载数据模板
                            </span>
                          </div>
                        </el-form-item>
  
                        <el-form-item label="土石方情况">
                          <el-radio-group v-model="substationBuildingForms[bldg].soilType">
                            <el-radio label="岩质">岩质</el-radio>
                            <el-radio label="土质">土质</el-radio>
                          </el-radio-group>
                        </el-form-item>
  
                        <el-form-item label="施工工序">
                          <div class="process-section">
                            <div class="process-btn-row">
                              <button
                                v-for="proc in substationBuildingProcessOptions"
                                :key="proc"
                                type="button"
                                class="process-btn"
                                :class="{ disabled: substationBuildingForms[bldg].processes.includes(proc) }"
                                :disabled="substationBuildingForms[bldg].processes.includes(proc)"
                                @click="addSsBldgProcess(bldg, proc)"
                              >
                                {{ proc }}
                              </button>
                            </div>
                            <div class="process-hint">
                              说明：请按照实际扫描工序选择，系统会按照该工序及设计顺序计算工程量。
                            </div>
                            <div
                              v-if="substationBuildingForms[bldg].processes.length"
                              class="process-sequence"
                            >
                              <template
                                v-for="(p, idx) in substationBuildingForms[bldg].processes"
                                :key="idx"
                              >
                                <span v-if="idx > 0" class="arrow">→</span>
                                <span class="process-tag">{{ p }}</span>
                              </template>
                            </div>
                          </div>
                        </el-form-item>
                      </el-form>
                    </div>
                  </template>
  
                  <!-- 站内道路 -->
                  <div
                    v-if="substationForm.projectsChecked.includes('站内道路')"
                    class="road-sub-form"
                  >
                    <div class="road-sub-title">站内道路</div>
  
                    <el-form :model="substationRoadForm" label-width="140px">
                      <div class="width-row">
                        <el-form-item label="路面宽度" required>
                          <el-input
                            v-model="substationRoadForm.roadWidth"
                            placeholder="请输入"
                            @input="(v) => onNumericInput(substationRoadForm, 'roadWidth', v)"
                          >
                            <template #append>m</template>
                          </el-input>
                        </el-form-item>
  
                        <el-form-item label="路基宽度" required>
                          <el-input
                            v-model="substationRoadForm.baseWidth"
                            placeholder="请输入"
                            @input="(v) => onNumericInput(substationRoadForm, 'baseWidth', v)"
                          >
                            <template #append>m</template>
                          </el-input>
                        </el-form-item>
                      </div>
  
                      <el-form-item label="道路中心线" required>
                        <input
                          type="file"
                          accept=".kml,.kmz"
                          style="display:none"
                          ref="ssRoadCenterInput"
                          @change="handleSsRoadFileChange($event, 'centerLine')"
                        />
                        <el-button type="primary" plain size="small" :icon="UploadIcon" @click="ssRoadCenterInput?.click()">
                          点击上传
                        </el-button>
                        <span v-if="substationRoadForm.centerLine" class="uploaded-name">
                          {{ substationRoadForm.centerLine }}
                        </span>
                        <div class="upload-hint">支持kml/kmz格式（须有道路编号）</div>
                      </el-form-item>
  
                      <el-form-item label="路面纵断高程海拔">
                        <input
                          type="file"
                          accept=".xlsx,.kml,.kmz"
                          style="display:none"
                          ref="ssRoadElevationInput"
                          @change="handleSsRoadFileChange($event, 'elevation')"
                        />
                        <el-button type="primary" plain size="small" :icon="UploadIcon" @click="ssRoadElevationInput?.click()">
                          点击上传
                        </el-button>
                        <span v-if="substationRoadForm.elevation" class="uploaded-name">
                          {{ substationRoadForm.elevation }}
                        </span>
                        <div class="upload-hint">
                          支持xlsx,kml/kmz格式，xlsx请
                          <span class="download-link" @click.stop="handleDownloadTemplate('elevation')">
                            下载数据模板
                          </span>
                        </div>
                      </el-form-item>
  
                      <el-form-item label="施工工序" required>
                        <div class="process-section">
                          <div class="process-btn-row">
                            <button
                              v-for="proc in processOptions"
                              :key="proc.key"
                              type="button"
                              class="process-btn"
                              :class="{ disabled: isSsRoadProcessSelected(proc.key) }"
                              :disabled="isSsRoadProcessSelected(proc.key)"
                              @click="addSsRoadProcess(proc)"
                            >
                              {{ proc.key }}
                            </button>
                          </div>
                          <div class="process-hint">
                            说明：请按照实际扫描的工序选择，系统会按照该工序及顺序计算工程量。
                          </div>
                          <div v-if="substationRoadForm.processes.length" class="process-sequence">
                            <template
                              v-for="(proc, index) in substationRoadForm.processes"
                              :key="index"
                            >
                              <span v-if="index > 0" class="arrow">→</span>
                              <span class="process-tag">
                                {{ proc.key }}
                                <template v-if="proc.needThickness">
                                  （厚度
                                  <el-input
                                    v-model="proc.thickness"
                                    size="small"
                                    placeholder="0"
                                    style="width: 56px; margin: 0 4px"
                                  />
                                  cm）
                                </template>
                              </span>
                            </template>
                          </div>
                        </div>
                      </el-form-item>
                    </el-form>
                  </div>
                </div>
              </template>
  
              <template v-else>
                <div class="tab-empty">
                  {{ tabs.find((t) => t.key === activeTab)?.label }} 内容待开发
                </div>
              </template>
            </div>
  
            <div class="form-actions">
              <el-button @click="handleCancel">取消</el-button>
              <el-button type="primary" @click="handleSave">保存</el-button>
            </div>
          </div>
        </template>
      </div>
    </div>
  </template>
  
  <script setup>
  import { ref, reactive, nextTick } from 'vue'
  import { useRoute, useRouter } from 'vue-router'
  import { ElMessage } from 'element-plus'
  import { ArrowLeft, ArrowRight, Upload as UploadIcon, Edit, Close } from '@element-plus/icons-vue'
  import TdMap from '@/pages/tdMap/index.vue'
  
  defineOptions({
    name: 'designData'
  })
  
  const route = useRoute()
  const router = useRouter()
  
  const isCollapsed = ref(false)
  const projectName = route.query.projectName || '项目详情'
  
  const tabs = [
    { key: 'road', label: '道路' },
    { key: 'fanBase', label: '风机基础' },
    { key: 'liftingPlatform', label: '吊装平台' },
    { key: 'substation', label: '升压站' }
  ]
  
  const activeTab = ref('road')
  
  // ---- 道路 ----
  const roadTypeOptions = ['新建场内道路', '新建进站道路', '改扩建道路', '检修道路']
  const mainRoadTypes = ['新建场内道路', '新建进站道路', '改扩建道路']
  
  const keyDataFormRef = ref(null)
  
  const keyDataForm = reactive({
    roadTypeChecked: []
  })
  
  const roadTypeRules = [
    {
      type: 'array',
      required: true,
      min: 1,
      message: '请至少选择一种道路类型',
      trigger: 'change'
    }
  ]
  
  const processOptions = [
    { key: '土石方', needThickness: false },
    { key: '换填', needThickness: false },
    { key: '垫层', needThickness: true },
    { key: '基层', needThickness: true },
    { key: '面层', needThickness: true },
    { key: '挡墙', needThickness: false },
    { key: '边沟', needThickness: false }
  ]
  
  const createRoadForm = () => ({
    roadWidth: '',
    baseWidth: '',
    centerLine: '',
    elevation: '',
    earthwork: '',
    processes: []
  })
  
  const mainRoadForms = reactive({
    新建场内道路: createRoadForm(),
    新建进站道路: createRoadForm(),
    改扩建道路: createRoadForm()
  })
  
  const repairRoadForm = reactive({
    roadWidth: ''
  })
  
  const isProcessSelected = (type, key) => {
    return mainRoadForms[type].processes.some((p) => p.key === key)
  }
  
  const addProcess = (type, proc) => {
    if (isProcessSelected(type, proc.key)) return
    mainRoadForms[type].processes.push({
      key: proc.key,
      needThickness: proc.needThickness,
      thickness: ''
    })
  }
  
  // ---- 风机基础 ----
  const fanBaseProcessOptions = [
    { key: '土石方', needThickness: false },
    { key: '垫层', needThickness: true },
    { key: '绑扎钢筋', needThickness: false },
    { key: '教主模板', needThickness: false },
    { key: '混凝土基础', needThickness: false },
    { key: '基础回填', needThickness: false },
    { key: '平台回复', needThickness: false }
  ]
  
  let schemeIdCounter = 0
  
  const createFanBaseScheme = () => ({
    id: ++schemeIdCounter,
    name: `基础方案${schemeIdCounter}`,
    nameInput: `基础方案${schemeIdCounter}`,
    editing: false,
    soilType: '土质',
    processes: [],
    dwgFile: '',
    keyDataFile: '',
    earthDataFile: ''
  })
  
  const fanBaseSchemes = ref([])
  
  const schemeNameInputRefs = ref([])
  
  const addFanBaseScheme = () => {
    fanBaseSchemes.value.push(createFanBaseScheme())
  }
  
  const startEditSchemeName = async (index) => {
    fanBaseSchemes.value[index].nameInput = fanBaseSchemes.value[index].name
    fanBaseSchemes.value[index].editing = true
    await nextTick()
    const inputs = schemeNameInputRefs.value
    if (inputs && inputs[index]) {
      const el = inputs[index].$el || inputs[index]
      const input = el.querySelector ? el.querySelector('input') : null
      if (input) input.focus()
    }
  }
  
  const confirmSchemeName = (index) => {
    const val = fanBaseSchemes.value[index].nameInput.trim()
    if (!val) {
      ElMessage.warning('方案名称不能为空')
      return
    }
    fanBaseSchemes.value[index].name = val
    fanBaseSchemes.value[index].editing = false
  }
  
  const isFanProcessSelected = (schemeIndex, key) => {
    return fanBaseSchemes.value[schemeIndex].processes.some((p) => p.key === key)
  }
  
  const toggleFanProcess = (schemeIndex, proc) => {
    const processes = fanBaseSchemes.value[schemeIndex].processes
    const existingIndex = processes.findIndex((p) => p.key === proc.key)
    if (existingIndex !== -1) {
      processes.splice(existingIndex, 1)
    } else {
      processes.push({
        key: proc.key,
        needThickness: proc.needThickness,
        thickness: ''
      })
    }
  }
  
  const removeFanBaseScheme = (index) => {
    fanBaseSchemes.value.splice(index, 1)
  }
  
  const fanFileInputRefs = {}
  
  const setFanFileRef = (el, index, field) => {
    if (el) {
      fanFileInputRefs[`${index}-${field}`] = el
    }
  }
  
  const triggerFanFileInput = (index, field) => {
    const input = fanFileInputRefs[`${index}-${field}`]
    if (input) input.click()
  }
  
  const handleFanFileChange = (event, index, field) => {
    const file = event.target.files[0]
    if (!file) return
    if (field === 'dwg') fanBaseSchemes.value[index].dwgFile = file.name
    else if (field === 'keyData') fanBaseSchemes.value[index].keyDataFile = file.name
    else if (field === 'earthData') fanBaseSchemes.value[index].earthDataFile = file.name
    event.target.value = ''
  }
  
  // ---- 吊装平台 ----
  const liftingPlatformForm = reactive({
    dwgFile: '',
    boundaryFile: '',
    earthFile: '',
    soilType: '土质'
  })
  
  const lpDwgInput = ref(null)
  const lpBoundaryInput = ref(null)
  const lpEarthInput = ref(null)
  
  const handleLpFileChange = (event, field) => {
    const file = event.target.files[0]
    if (!file) return
    if (field === 'dwg') liftingPlatformForm.dwgFile = file.name
    else if (field === 'boundary') liftingPlatformForm.boundaryFile = file.name
    else if (field === 'earth') liftingPlatformForm.earthFile = file.name
    event.target.value = ''
  }
  
  // ---- 升压站 ----
  const substationProjectOptions = ['综合楼', '生产楼', '附属用房', '站内道路', '危废间']
  const substationBuildingTypes = ['综合楼', '生产楼', '附属用房', '危废间']
  const substationBuildingProcessOptions = [
    '场地平整',
    '基坑开挖',
    '垫层',
    '底板钢筋',
    '底板浇筑',
    '基础钢筋绑扎',
    '基础浇筑',
    '框架钢筋绑扎',
    '框架浇筑'
  ]
  
  const substationFormRef = ref(null)
  const substationForm = reactive({
    dwgFiles: [],
    projectsChecked: []
  })
  
  const substationProjectRules = [
    {
      type: 'array',
      required: true,
      min: 1,
      message: '请至少选择一个施工项目',
      trigger: 'change'
    }
  ]
  
  const ssDwgInput = ref(null)
  const ssRoadCenterInput = ref(null)
  const ssRoadElevationInput = ref(null)
  
  const handleSsDwgChange = (event) => {
    const files = Array.from(event.target.files || [])
    for (const f of files) {
      if (substationForm.dwgFiles.length >= 5) {
        ElMessage.warning('最多上传5个文件')
        break
      }
      if (f.size > 100 * 1024 * 1024) {
        ElMessage.warning(`【${f.name}】超过100M`)
        continue
      }
      substationForm.dwgFiles.push(f.name)
    }
    event.target.value = ''
  }
  
  const removeSsDwgFile = (index) => {
    substationForm.dwgFiles.splice(index, 1)
  }
  
  const createSubstationBuildingForm = () => ({
    wallFile: '',
    height: '',
    earthFile: '',
    soilType: '土质',
    processes: []
  })
  
  const substationBuildingForms = reactive({
    综合楼: createSubstationBuildingForm(),
    生产楼: createSubstationBuildingForm(),
    附属用房: createSubstationBuildingForm(),
    危废间: createSubstationBuildingForm()
  })
  
  const ssBldgFileInputRefs = {}
  const setSsBldgRef = (bldg, field, el) => {
    ssBldgFileInputRefs[`${bldg}-${field}`] = el
  }
  const triggerSsBldgFile = (bldg, field) => {
    const input = ssBldgFileInputRefs[`${bldg}-${field}`]
    if (input) input.click()
  }
  const handleSsBldgFileChange = (event, bldg, field) => {
    const file = event.target.files[0]
    if (!file) return
    substationBuildingForms[bldg][field] = file.name
    event.target.value = ''
  }
  
  const addSsBldgProcess = (bldg, proc) => {
    if (substationBuildingForms[bldg].processes.includes(proc)) return
    substationBuildingForms[bldg].processes.push(proc)
  }
  
  const substationRoadForm = reactive({
    roadWidth: '',
    baseWidth: '',
    centerLine: '',
    elevation: '',
    processes: []
  })
  
  const handleSsRoadFileChange = (event, field) => {
    const file = event.target.files[0]
    if (!file) return
    substationRoadForm[field] = file.name
    event.target.value = ''
  }
  
  const isSsRoadProcessSelected = (key) => {
    return substationRoadForm.processes.some((p) => p.key === key)
  }
  const addSsRoadProcess = (proc) => {
    if (isSsRoadProcessSelected(proc.key)) return
    substationRoadForm.processes.push({
      key: proc.key,
      needThickness: proc.needThickness,
      thickness: ''
    })
  }
  
  const onNumericInput = (obj, field, value) => {
    const cleaned = String(value).replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1')
    obj[field] = cleaned
  }
  
  // ---- 公共 ----
  const handleDownloadTemplate = (type) => {
    ElMessage.info(`下载 ${type} 数据模板`)
  }
  
  const toggleCollapse = () => {
    isCollapsed.value = !isCollapsed.value
  }
  
  const goProjectManage = () => {
    router.push('/projectManage')
  }
  
  const handleCancel = () => {
    router.push('/projectManage')
  }
  
  const handleSave = async () => {
    if (activeTab.value === 'road') {
      if (keyDataForm.roadTypeChecked.length === 0) {
        ElMessage.error('请至少选择一种道路类型')
        return
      }
      for (const type of mainRoadTypes) {
        if (keyDataForm.roadTypeChecked.includes(type)) {
          const form = mainRoadForms[type]
          if (!form.roadWidth) {
            ElMessage.error(`请填写【${type}】的路面宽度`)
            return
          }
          if (!form.baseWidth) {
            ElMessage.error(`请填写【${type}】的路基宽度`)
            return
          }
          if (form.processes.length === 0) {
            ElMessage.error(`请选择【${type}】的施工工序`)
            return
          }
        }
      }
      if (keyDataForm.roadTypeChecked.includes('检修道路')) {
        if (!repairRoadForm.roadWidth) {
          ElMessage.error('请填写【检修道路】的路面宽度')
          return
        }
      }
    }
  
    if (activeTab.value === 'fanBase') {
      for (let i = 0; i < fanBaseSchemes.value.length; i++) {
        const scheme = fanBaseSchemes.value[i]
        if (!scheme.keyDataFile) {
          ElMessage.error(`【${scheme.name}】请上传关键数据`)
          return
        }
        if (!scheme.earthDataFile) {
          ElMessage.error(`【${scheme.name}】请上传土方量数据`)
          return
        }
        if (scheme.processes.length === 0) {
          ElMessage.error(`【${scheme.name}】请选择施工工序`)
          return
        }
      }
    }
  
    if (activeTab.value === 'liftingPlatform') {
      if (!liftingPlatformForm.boundaryFile) {
        ElMessage.error('请上传平台边界数据')
        return
      }
      if (!liftingPlatformForm.earthFile) {
        ElMessage.error('请上传土方量数据')
        return
      }
    }
  
    if (activeTab.value === 'substation') {
      if (substationForm.projectsChecked.length === 0) {
        ElMessage.error('请至少选择一个施工项目')
        return
      }
      for (const bldg of substationBuildingTypes) {
        if (!substationForm.projectsChecked.includes(bldg)) continue
        const f = substationBuildingForms[bldg]
        if (!f.wallFile) {
          ElMessage.error(`【${bldg}】请上传建筑外墙范围`)
          return
        }
        if (!f.height) {
          ElMessage.error(`【${bldg}】请输入建筑主体高度`)
          return
        }
        if (!f.earthFile) {
          ElMessage.error(`【${bldg}】请上传土石方量`)
          return
        }
      }
      if (substationForm.projectsChecked.includes('站内道路')) {
        if (!substationRoadForm.roadWidth) {
          ElMessage.error('【站内道路】请输入路面宽度')
          return
        }
        if (!substationRoadForm.baseWidth) {
          ElMessage.error('【站内道路】请输入路基宽度')
          return
        }
        if (!substationRoadForm.centerLine) {
          ElMessage.error('【站内道路】请上传道路中心线')
          return
        }
        if (substationRoadForm.processes.length === 0) {
          ElMessage.error('【站内道路】请选择施工工序')
          return
        }
      }
    }
  
    ElMessage.success('设计数据保存成功')
    router.push('/projectManage')
  }
  </script>
  
  <style scoped>
  .design-data-page {
    position: relative;
    width: 100%;
    height: calc(100vh - 80px);
    overflow: hidden;
  }
  
  .page-map {
    position: absolute;
    inset: 0;
    z-index: 1;
    width: 100%;
    height: 100%;
  }
  
  .form-panel {
    position: absolute;
    left: 0;
    top: 0;
    z-index: 20;
    width: 50%;
    height: 100%;
    background: rgba(255, 255, 255, 0.96);
    box-shadow: 4px 0 18px rgba(0, 0, 0, 0.14);
    transition: transform 0.25s ease;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
  }
  
  .form-panel.collapsed {
    transform: translateX(-100%);
  }
  
  .collapse-btn {
    position: absolute;
    right: -28px;
    top: 50%;
    z-index: 30;
    width: 28px;
    height: 56px;
    border: none;
    border-radius: 0 28px 28px 0;
    background: #ffffff;
    color: #409eff;
    box-shadow: 4px 0 12px rgba(0, 0, 0, 0.14);
    cursor: pointer;
    transform: translateY(-50%);
  }
  
  .breadcrumb {
    flex-shrink: 0;
    height: 52px;
    padding: 0 28px;
    display: flex;
    align-items: center;
    font-size: 14px;
    color: #606266;
    box-sizing: border-box;
  }
  
  .breadcrumb-link {
    color: #acacac;
    cursor: pointer;
  }
  
  .breadcrumb-link:hover {
    color: #303133;
  }
  
  .separator {
    margin: 0 8px;
    color: #c0c4cc;
  }
  
  .form-wrapper {
    flex: 1;
    overflow-y: auto;
    padding: 0 28px 20px;
    box-sizing: border-box;
  }
  
  .form-title {
    margin: 16px 0 20px;
    text-align: center;
    font-size: 22px;
    font-weight: 600;
    color: #303133;
  }
  
  .tab-buttons {
    display: flex;
    gap: 12px;
    margin-bottom: 20px;
  }
  
  .tab-btn {
    flex: 1;
    height: 40px;
    border: 1px solid #e4e7ed;
    border-radius: 6px;
    background: #f5f7fa;
    color: #606266;
    font-size: 14px;
    cursor: pointer;
    transition: all 0.2s;
  }
  
  .tab-btn:hover {
    border-color: #409eff;
    color: #409eff;
  }
  
  .tab-btn.active {
    background: #409eff;
    border-color: #409eff;
    color: #ffffff;
    font-weight: 500;
  }
  
  .tab-content {
    min-height: 100px;
  }
  
  .section-block {
    margin-bottom: 20px;
  }
  
  .section-title {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 15px;
    font-weight: 600;
    color: #303133;
    margin-bottom: 14px;
  }
  
  .title-bar {
    display: inline-block;
    width: 3px;
    height: 16px;
    border-radius: 2px;
    background: #303133;
  }
  
  .upload-hint {
    margin-top: 6px;
    font-size: 12px;
    color: #909399;
    line-height: 18px;
  }
  
  .download-link {
    color: #409eff;
    cursor: pointer;
  }
  
  .download-link:hover {
    color: #66b1ff;
  }
  
  .road-sub-form {
    margin: 10px 0;
    padding: 16px;
    background: #f5f7fa;
    border-radius: 6px;
  }
  
  .road-sub-title {
    font-size: 14px;
    font-weight: 600;
    color: #303133;
    margin-bottom: 14px;
  }
  
  .width-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  
  .width-row :deep(.el-form-item) {
    margin-bottom: 18px;
  }
  
  .process-section {
    width: 100%;
  }
  
  .process-btn-row {
    display: flex;
    flex-wrap: nowrap;
    gap: 8px;
    margin-bottom: 8px;
  }
  
  .process-btn {
    padding: 4px 12px;
    border: 1px solid #d9d9d9;
    border-radius: 4px;
    background: #ffffff;
    color: #303133;
    font-size: 13px;
    cursor: pointer;
    white-space: nowrap;
    transition: all 0.2s;
  }
  
  .process-btn:hover:not(.disabled) {
    border-color: #409eff;
    color: #409eff;
  }
  
  .process-btn.disabled {
    background: #f5f5f5;
    color: #c0c4cc;
    border-color: #e4e7ed;
    cursor: not-allowed;
  }
  
  .process-btn.active {
    background: #ecf5ff;
    color: #409eff;
    border-color: #409eff;
  }
  
  .process-hint {
    font-size: 12px;
    color: #909399;
    line-height: 18px;
    margin-bottom: 10px;
  }
  
  .process-sequence {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px;
    padding: 10px;
    background: #ffffff;
    border: 1px solid #e4e7ed;
    border-radius: 4px;
    min-height: 40px;
  }
  
  .process-tag {
    display: inline-flex;
    align-items: center;
    font-size: 13px;
    color: #303133;
  }
  
  .arrow {
    color: #909399;
    font-size: 13px;
    padding: 0 2px;
  }
  
  .tab-empty {
    padding: 60px 0;
    text-align: center;
    color: #909399;
    font-size: 14px;
  }
  
  .form-actions {
    margin-top: 24px;
    display: flex;
    justify-content: center;
    gap: 16px;
    padding-bottom: 20px;
  }
  
  /* 风机基础 */
  .add-scheme-row {
    margin-bottom: 10px;
  }
  
  .add-scheme-btn {
    color: #409eff;
    font-size: 14px;
    cursor: pointer;
    user-select: none;
  }
  
  .add-scheme-btn:hover {
    cursor: pointer;
    opacity: 0.8;
  }
  
  .fan-base-scheme-block {
    margin: 10px 0;
    padding: 16px;
    background: #f5f7fa;
    border-radius: 6px;
  }
  
  .scheme-header {
    margin-bottom: 14px;
  }
  
  .scheme-title-row {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  
  .scheme-name {
    font-size: 14px;
    font-weight: 600;
    color: #303133;
  }
  
  .scheme-edit-icon {
    font-size: 14px;
    color: #909399;
    cursor: pointer;
  }
  
  .scheme-edit-icon:hover {
    color: #409eff;
  }
  
  .scheme-close-icon {
    margin-left: auto;
    font-size: 14px;
    color: #909399;
    cursor: pointer;
  }
  
  .scheme-close-icon:hover {
    color: #f56c6c;
  }
  
  .scheme-form {
    margin-top: 0;
  }
  
  .uploaded-name {
    margin-left: 10px;
    font-size: 12px;
    color: #67c23a;
  }
  
  .lifting-platform-block {
    margin: 10px 0;
    padding: 16px;
    background: #f5f7fa;
    border-radius: 6px;
  }
  
  .lifting-platform-title {
    font-size: 14px;
    font-weight: 600;
    color: #303133;
    margin-bottom: 14px;
  }
  
  .ss-file-list {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin-top: 6px;
  }
  
  .ss-file-item {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  
  .ss-file-remove {
    cursor: pointer;
    color: #909399;
    font-size: 14px;
  }
  .ss-file-remove:hover {
    color: #f56c6c;
  }
  </style>
  